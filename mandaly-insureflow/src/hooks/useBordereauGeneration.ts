import { useMutation, useQueryClient } from "@tanstack/react-query";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { useFilteredProfileIds } from "./useFilteredProfileIds";
import { toast } from "sonner";
import { generateBordereauPDF } from "@/components/bordereaux/BordereauPDFGenerator";
import type { BordereauLineItem } from "@/lib/validations/bordereau";

interface GenerateBordereauParams {
  periodStart: Date;
  periodEnd: Date;
}

interface ContractData {
  id: string;
  contract_number: string;
  premium_amount: number;
  commission_rate: number;
  commission_amount: number;
  start_date: string;
  created_at: string;
  lead: {
    first_name: string;
    last_name: string;
  } | null;
  company: {
    name: string;
  } | null;
}

// Fonction utilitaire pour générer le numéro de bordereau
const generateBordereauNumber = (periodStart: Date, periodEnd: Date): string => {
  const year = periodStart.getFullYear();
  const month = String(periodStart.getMonth() + 1).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `BDX-${year}-${month}-${random}`;
};

export const useBordereauGeneration = () => {
  const queryClient = useQueryClient();
  const { currentProfileId, currentUserId } = useFilteredProfileIds();

  const mutation = useMutation({
    mutationFn: async (params: GenerateBordereauParams) => {
      if (!currentProfileId || !currentUserId) {
        throw new Error("Profil utilisateur non trouvé");
      }

      // 1. Récupérer le profil pour les informations PDF
      const { data: profile, error: profileError } = await bff
        .from("profiles")
        .select("*")
        .eq("id", currentProfileId)
        .single();

      if (profileError || !profile) {
        throw new Error("Impossible de récupérer les informations du profil");
      }

      // 2. Query des contrats dans la période
      const startDate = params.periodStart.toISOString().split('T')[0];
      const endDate = params.periodEnd.toISOString().split('T')[0];

      console.log("Période de recherche:", { startDate, endDate, currentUserId, currentProfileId });

      // Debug: Récupérer TOUS les contrats de l'utilisateur pour voir les statuts disponibles
      const { data: allUserContracts } = await bff
        .from("contracts")
        .select("id, status, owner_id")
        .eq("owner_id", currentUserId);

      console.log("DEBUG - Tous les contrats de cet owner_id:", allUserContracts);
      console.log("DEBUG - currentUserId (auth):", currentUserId);
      console.log("DEBUG - currentProfileId:", currentProfileId);

      const { data: contracts, error: contractsError } = await bff
        .from("contracts")
        .select(`
          id,
          contract_number,
          premium_amount,
          commission_rate,
          commission_amount,
          start_date,
          created_at,
          status,
          owner_id,
          lead:leads(first_name, last_name),
          company:insurance_companies(name)
        `)
        .eq("owner_id", currentUserId);

      console.log("Tous les contrats récupérés (sans filtre statut):", contracts?.length || 0);
      console.log("Détails contrats:", contracts);

      if (contractsError) {
        throw new Error("Erreur lors de la récupération des contrats: " + contractsError.message);
      }

      if (!contracts || contracts.length === 0) {
        throw new Error("Aucun contrat trouvé pour cet utilisateur");
      }

      // Filtrer par statut - inclure tous les statuts sauf "devis"
      const validContracts = contracts.filter(c =>
        c.status !== "devis" && c.status !== "annule" && c.status !== "resilie"
      );

      console.log("Contrats valides (hors devis/annulé/résilié):", validContracts.length);
      console.log("Statuts trouvés:", [...new Set(contracts.map(c => c.status))]);

      if (validContracts.length === 0) {
        throw new Error(`Aucun contrat valide trouvé. Statuts disponibles: ${[...new Set(contracts.map(c => c.status))].join(', ')}`);
      }

      // 3. Calculer le total des commissions
      const totalCommission = validContracts.reduce(
        (sum, contract) => sum + (contract.commission_amount || 0),
        0
      );

      // 4. Vérifier si un bordereau existe déjà pour cette période
      const { data: existingBordereau } = await bff
        .from("bordereaux")
        .select("id, bordereau_number")
        .eq("owner_id", currentProfileId)
        .eq("period_start", startDate)
        .eq("period_end", endDate)
        .eq("is_manual", false)
        .maybeSingle();

      if (existingBordereau) {
        throw new Error(`Un bordereau existe déjà pour cette période (${existingBordereau.bordereau_number}). Supprimez-le d'abord si vous souhaitez en créer un nouveau.`);
      }

      // 5. Générer le numéro unique du bordereau
      const bordereauNumber = generateBordereauNumber(params.periodStart, params.periodEnd);

      // 6. Créer le bordereau dans la base de données
      console.log("Création bordereau avec:", {
        bordereau_number: bordereauNumber,
        owner_id: currentProfileId,
        period_start: startDate,
        period_end: endDate,
        total_commission: totalCommission,
      });

      const { data: bordereau, error: bordereauError } = await bff
        .from("bordereaux")
        .insert({
          bordereau_number: bordereauNumber,
          owner_id: currentProfileId,
          company_id: null, // Toutes les compagnies
          period_start: startDate,
          period_end: endDate,
          total_commission: totalCommission,
          status: "en_attente",
          is_manual: false,
        })
        .select()
        .single();

      if (bordereauError) {
        console.error("Erreur détaillée bordereau:", bordereauError);
        throw new Error(`Erreur lors de la création du bordereau: ${bordereauError.message || JSON.stringify(bordereauError)}`);
      }

      if (!bordereau) {
        throw new Error("Bordereau créé mais données non retournées");
      }

      // 6. Créer les line items
      const lineItems: Omit<BordereauLineItem, "id" | "created_at">[] = validContracts.map((contract: ContractData) => ({
        bordereau_id: bordereau.id,
        contract_id: contract.id,
        date_signature: contract.created_at?.split('T')[0] || null,
        date_effet: contract.start_date || null,
        police_number: contract.contract_number || null,
        company_name: contract.company?.name || "Non spécifié",
        client_name: contract.lead
          ? `${contract.lead.first_name || ''} ${contract.lead.last_name || ''}`.trim()
          : "Non spécifié",
        base_ht: contract.premium_amount || 0,
        base_ht_annuelle: (contract.premium_amount || 0) * 12,
        commission_rate: contract.commission_rate || 0,
        commission_amount: contract.commission_amount || 0,
      }));

      const { error: lineItemsError } = await bff
        .from("bordereau_line_items")
        .insert(lineItems);

      if (lineItemsError) {
        // Rollback: supprimer le bordereau si les line items échouent
        await bff.from("bordereaux").delete().eq("id", bordereau.id);
        throw new Error("Erreur lors de la création des lignes du bordereau");
      }

      // 7. Générer le PDF
      const pdfBlob = await generateBordereauPDF(
        {
          ...bordereau,
          line_items: lineItems as BordereauLineItem[],
        },
        profile
      );

      // 8. Upload du PDF vers Supabase Storage
      const fileName = `${bordereauNumber}.pdf`;
      const filePath = `${currentProfileId}/${fileName}`;

      const { error: uploadError } = await bff.storage
        .from("bordereaux")
        .upload(filePath, pdfBlob, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        console.error("Erreur upload PDF:", uploadError);
        // Ne pas échouer complètement si l'upload échoue
        // Le bordereau est créé, juste sans PDF
      }

      // 9. Obtenir l'URL publique du PDF
      const { data: { publicUrl } } = bff.storage
        .from("bordereaux")
        .getPublicUrl(filePath);

      // 10. Mettre à jour le bordereau avec l'URL du PDF
      const { error: updateError } = await bff
        .from("bordereaux")
        .update({ pdf_url: publicUrl })
        .eq("id", bordereau.id);

      if (updateError) {
        console.error("Erreur mise à jour URL PDF:", updateError);
      }

      return {
        ...bordereau,
        pdf_url: publicUrl,
        line_items: lineItems,
      };
    },
    onSuccess: (data) => {
      toast.success("Bordereau généré avec succès", {
        description: `${data.line_items?.length || 0} contrats inclus pour un total de ${data.total_commission.toFixed(2)} €`,
      });

      // Invalider les queries pour rafraîchir la liste
      queryClient.invalidateQueries({ queryKey: ["bordereaux"] });
      queryClient.invalidateQueries({ queryKey: ["bordereaux-stats"] });
    },
    onError: (error: Error) => {
      toast.error("Erreur lors de la génération", {
        description: error.message,
      });
    },
  });

  return {
    generateBordereau: mutation.mutate,
    isGenerating: mutation.isPending,
    error: mutation.error,
  };
};
