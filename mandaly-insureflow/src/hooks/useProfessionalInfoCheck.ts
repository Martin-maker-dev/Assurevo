import { useState, useCallback } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ProfessionalInfoStatus {
  isComplete: boolean;
  isLoading: boolean;
  missingFields: string[];
  /** Vérifie si l'action est autorisée et affiche un toast si non */
  checkAndWarn: () => boolean;
  /** Ouvre la modal des informations professionnelles */
  openModal: () => void;
  /** État de la modal */
  showModal: boolean;
  setShowModal: (show: boolean) => void;
  /** Refetch les données */
  refetch: () => void;
}

// Tous les champs requis de la modal "Informations professionnelles"
const PROFESSIONAL_FIELDS = [
  // Informations personnelles
  { key: "first_name", label: "Prénom" },
  { key: "last_name", label: "Nom" },
  { key: "phone", label: "Téléphone" },
  { key: "cabinet", label: "Nom du cabinet" },
  { key: "orias_number", label: "Numéro ORIAS" },
  // Informations société
  { key: "raison_sociale", label: "Raison sociale" },
  { key: "forme_juridique", label: "Forme juridique" },
  { key: "siret", label: "SIRET" },
  { key: "adresse", label: "Adresse professionnelle" },
  // Informations bancaires
  { key: "iban", label: "IBAN" },
  { key: "bic", label: "BIC" },
  { key: "titulaire_compte", label: "Titulaire du compte" },
  { key: "adresse_facturation", label: "Adresse de facturation" },
];

/**
 * Hook pour vérifier si les informations professionnelles sont complètes.
 * Utilisé pour bloquer les actions backend (création de leads, contrats, etc.)
 * si le profil n'est pas complet.
 */
export const useProfessionalInfoCheck = (): ProfessionalInfoStatus => {
  const [showModal, setShowModal] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["professionalInfo"],
    queryFn: async () => {
      const user = await getUser();

      if (!user) {
        return { isComplete: false, missingFields: PROFESSIONAL_FIELDS.map(f => f.label) };
      }

      const { data: profile, error } = await bff
        .from("profiles")
        .select("first_name, last_name, phone, cabinet, orias_number, raison_sociale, forme_juridique, siret, adresse, iban, bic, titulaire_compte, adresse_facturation")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) {
        console.error("[useProfessionalInfoCheck] Error fetching profile:", error);
        return { isComplete: false, missingFields: PROFESSIONAL_FIELDS.map(f => f.label) };
      }

      if (!profile) {
        return { isComplete: false, missingFields: PROFESSIONAL_FIELDS.map(f => f.label) };
      }

      // Vérifier les champs manquants
      const missing = PROFESSIONAL_FIELDS
        .filter((field) => !profile[field.key as keyof typeof profile] ||
          String(profile[field.key as keyof typeof profile]).trim() === "")
        .map((field) => field.label);

      return {
        isComplete: missing.length === 0,
        missingFields: missing,
      };
    },
    staleTime: 30000, // 30 secondes
    gcTime: 60000, // 1 minute
  });

  const isComplete = data?.isComplete ?? false;
  const missingFields = data?.missingFields ?? [];

  const checkAndWarn = useCallback((): boolean => {
    if (isComplete) {
      return true;
    }

    toast.error("Informations professionnelles requises", {
      description: "Veuillez compléter vos informations professionnelles pour effectuer cette action.",
      action: {
        label: "Compléter",
        onClick: () => setShowModal(true),
      },
      duration: 5000,
    });

    return false;
  }, [isComplete]);

  const openModal = useCallback(() => {
    setShowModal(true);
  }, []);

  const handleRefetch = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["professionalInfo"] });
    queryClient.invalidateQueries({ queryKey: ["profile"] });
    refetch();
  }, [queryClient, refetch]);

  return {
    isComplete,
    isLoading,
    missingFields,
    checkAndWarn,
    openModal,
    showModal,
    setShowModal,
    refetch: handleRefetch,
  };
};
