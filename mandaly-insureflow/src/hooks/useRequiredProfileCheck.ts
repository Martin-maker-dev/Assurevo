import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

interface ProfileStatus {
  isComplete: boolean;
  isLoading: boolean;
  userId: string | null;
}

/**
 * Hook pour vérifier si les informations de base obligatoires sont remplies
 * Vérifie uniquement : prénom, nom, téléphone, cabinet
 * Les informations professionnelles (ORIAS, SIRET, IBAN) sont optionnelles
 * et seront demandées uniquement lors du paiement
 * Retourne true si toutes les infos de base sont présentes, false sinon
 */
export const useRequiredProfileCheck = (): ProfileStatus => {
  const [isComplete, setIsComplete] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    checkProfileCompleteness();
  }, []);

  const checkProfileCompleteness = async () => {
    try {
      const user = await getUser();

      if (!user) {
        console.log("[ProfileCheck] No user found");
        setIsLoading(false);
        return;
      }

      setUserId(user.id);

      // Récupérer le profil
      const { data: profile, error } = await bff
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (error) {
        console.error("[ProfileCheck] Error fetching profile:", error);
        setIsComplete(false);
        setIsLoading(false);
        return;
      }

      console.log("[ProfileCheck] Profile data:", profile);

      // Vérifier uniquement les champs de base obligatoires
      // Les informations professionnelles (ORIAS, SIRET, IBAN) sont optionnelles
      // et seront demandées uniquement lors du paiement
      const basicRequiredFields = {
        first_name: profile?.first_name,
        last_name: profile?.last_name,
        phone: profile?.phone,
        cabinet: profile?.cabinet,
      };

      // Trouver les champs manquants
      const missingFields = Object.entries(basicRequiredFields)
        .filter(([_, value]) => !value || value.toString().trim() === "")
        .map(([key, _]) => key);

      const allFieldsFilled = missingFields.length === 0;

      console.log("[ProfileCheck] Missing basic fields:", missingFields);
      console.log("[ProfileCheck] Basic profile complete:", allFieldsFilled);

      setIsComplete(allFieldsFilled);
      setIsLoading(false);
    } catch (error) {
      console.error("[ProfileCheck] Error checking profile completeness:", error);
      setIsComplete(false);
      setIsLoading(false);
    }
  };

  return { isComplete, isLoading, userId };
};
