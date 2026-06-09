import { ProfessionalInfoModal } from "@/components/ProfessionalInfoModal";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";

interface ProfessionalInfoGateProps {
  children: React.ReactNode;
}

/**
 * Composant gate qui affiche une modal pour compléter les informations professionnelles.
 *
 * Comportement:
 * - La modal est NON-BLOQUANTE (l'utilisateur peut la fermer et accéder au contenu)
 * - Affiche la modal une seule fois par session si les infos sont incomplètes
 * - Vérifie les champs: ORIAS, raison sociale, forme juridique, SIRET,
 *   adresse, IBAN, BIC, titulaire compte, adresse facturation
 * - N'affiche la modal QUE si l'utilisateur a un abonnement actif
 */
export const ProfessionalInfoGate = ({ children }: ProfessionalInfoGateProps) => {
  const [showModal, setShowModal] = useState(false);
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const queryClient = useQueryClient();
  const { isSubscribed, isLoading: subscriptionLoading } = useSubscriptionStatus();

  useEffect(() => {
    const checkProfessionalInfo = async () => {
      try {
        const user = await getUser();
        if (!user) {
          return;
        }

        setUserId(user.id);

        // Vérifier si on a déjà montré la modal dans cette session
        const modalShownKey = `professionalInfoModalShown_${user.id}`;
        const alreadyShown = sessionStorage.getItem(modalShownKey);

        if (alreadyShown) {
          return;
        }

        // Récupérer les informations professionnelles
        const { data: profile } = await bff
          .from("profiles")
          .select("orias_number, raison_sociale, forme_juridique, siret, adresse, iban, bic, titulaire_compte, adresse_facturation")
          .eq("user_id", user.id)
          .maybeSingle();

        // Vérifier si les informations professionnelles sont complètes
        const isProfessionalInfoComplete =
          profile?.orias_number &&
          profile?.raison_sociale &&
          profile?.forme_juridique &&
          profile?.siret &&
          profile?.adresse &&
          profile?.iban &&
          profile?.bic &&
          profile?.titulaire_compte &&
          profile?.adresse_facturation;

        console.log("[ProfessionalInfoGate] Professional info complete:", isProfessionalInfoComplete);
        console.log("[ProfessionalInfoGate] User subscribed:", isSubscribed);

        // Afficher la modal si les informations sont incomplètes ET l'utilisateur est abonné
        if (!isProfessionalInfoComplete && isSubscribed === true) {
          setShowModal(true);
          // Marquer comme montré pour cette session
          sessionStorage.setItem(modalShownKey, 'true');
        }
      } catch (error) {
        console.error("[ProfessionalInfoGate] Error checking professional info:", error);
      }
    };

    // Attendre que le statut d'abonnement soit chargé avant de vérifier
    if (!subscriptionLoading && isSubscribed !== null) {
      checkProfessionalInfo();
    }
  }, [subscriptionLoading, isSubscribed]);

  // Toujours afficher le contenu, avec la modal en overlay si nécessaire
  return (
    <>
      {children}
      <ProfessionalInfoModal
        open={showModal}
        onOpenChange={(open) => {
          setShowModal(open);
        }}
        userId={userId}
        isRequired={false}
        onComplete={() => {
          queryClient.invalidateQueries({ queryKey: ['profile'] });
          setShowModal(false);
        }}
      />
    </>
  );
};
