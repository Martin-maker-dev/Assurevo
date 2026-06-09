import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ProfileCompletionStatus {
  isComplete: boolean;
  isLoading: boolean;
  missingFields: string[];
}

/**
 * Hook pour vérifier si le profil utilisateur est complet
 * Redirige automatiquement vers l'étape 2 si des champs obligatoires sont manquants
 * Ne s'active que si l'utilisateur a un abonnement actif
 */
export const useProfileCompletion = (shouldRedirect: boolean = true): ProfileCompletionStatus => {
  const navigate = useNavigate();
  const [isComplete, setIsComplete] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  useEffect(() => {
    const checkProfileCompletion = async () => {
      try {
        const user = await getUser();

        if (!user) {
          if (shouldRedirect) {
            navigate("/auth");
          }
          return;
        }

        // Vérifier si l'utilisateur a un abonnement actif
        const { data: subscription } = await bff
          .from("subscriptions")
          .select("status")
          .eq("user_id", user.id)
          .maybeSingle();

        // Si pas d'abonnement actif, ignorer la vérification du profil
        const isActive = subscription?.status === 'active' || subscription?.status === 'trialing';
        if (!isActive) {
          setIsComplete(true); // Considérer comme complet pour ne pas bloquer
          setIsLoading(false);
          return;
        }

        // Récupérer le profil de l'utilisateur
        const { data: profile, error } = await bff
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (error) {
          console.error("Error fetching profile:", error);
          setIsLoading(false);
          return;
        }

        // Liste des champs obligatoires de base
        // Les informations professionnelles (ORIAS, SIRET, IBAN) sont optionnelles
        // et seront demandées uniquement lors du paiement via ProfessionalInfoGate
        const requiredFields = [
          { key: "first_name", label: "Prénom" },
          { key: "last_name", label: "Nom" },
          { key: "phone", label: "Téléphone" },
        ];

        // Vérifier les champs manquants
        const missing = requiredFields
          .filter((field) => !profile[field.key] || profile[field.key].trim() === "")
          .map((field) => field.label);

        setMissingFields(missing);
        const complete = missing.length === 0;
        setIsComplete(complete);

        // Rediriger si des champs sont manquants et que la redirection est activée
        if (!complete && shouldRedirect) {
          toast.error(
            "Veuillez compléter vos informations de base pour accéder à cette page"
          );
          navigate("/signup/profile");
        }
      } catch (error) {
        console.error("Error checking profile completion:", error);
      } finally {
        setIsLoading(false);
      }
    };

    checkProfileCompletion();
  }, [navigate, shouldRedirect]);

  return { isComplete, isLoading, missingFields };
};
